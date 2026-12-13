/**
 * ts-source.ts — the TypeScript syntax adapter guard j reads `.ts` and `.tsx` through
 * (RTL PR 4, decisions P4-11, R4, R5).
 *
 * WHY A PARSER AND NOT A REGEX. Guard j has to tell `className="pl-3"` on `<SelectItem>`
 * from the same token on a `<span>` a few lines away, read the static parts of a template
 * literal without its interpolations, and know whether an object is a style. Those are
 * questions about a string's POSITION in the syntax tree. The TypeScript compiler is
 * already a dependency (`typescript`, used by `tsc -b`), and its parser answers them, so
 * no parser of our own is written.
 *
 * SYNTAX ONLY. One `ts.createSourceFile` per file: no program, no type checker, no module
 * resolution, so a file costs milliseconds and the guard never depends on the build. A
 * `CSSProperties` annotation is recognised by its TEXT, which is all a syntax tree has.
 *
 * ONE FILE ON PURPOSE. Everything guard j knows about the compiler's API is here, so a
 * future TypeScript that moves it (the native TypeScript 7 port) touches one file. The one
 * non-public read, `parseDiagnostics`, is behind `syntaxErrors()`, which throws rather
 * than reporting "no errors" if the API ever moves.
 *
 * OWNERS, NEVER LINES. A string's owner is where it is by structure:
 *   - inside a JSX attribute: the element's tag, the attribute, the element's path among
 *     JSX ancestors (`li>button`, with `:n` where same-tag siblings would collide), and
 *     the enclosing named declarations;
 *   - anywhere else: the chain of enclosing named declarations (`const PILL_ROW`,
 *     `function renderMobileRow`).
 * So inserting lines above a string does not change its owner, and moving it to another
 * element does.
 *
 * CLASS COMPOSITION (Codex's review, R4). The object keys of a `cn()` or `clsx()` call
 * are class names (`cn({ 'ml-4': active })`), read as strings with the owner the call
 * has. Only those two callees, the ones this repository uses: any other object's keys,
 * `cva()` variant names included, stay data.
 *
 * STYLE NAMES IN SCOPE (R5). `style={name}` makes a style of the object `name`
 * resolves to: the nearest enclosing block, function body or file that declares it,
 * a parameter of the same name shadowing it. Lexical scope is all this resolves; a
 * `var` hoisted out of a nested block is not followed, and is not a style.
 */
import ts from 'typescript';

/** Where a string, key or style write sits, by structure. */
export type TsOwner =
  | {
      readonly kind: 'jsx';
      readonly tag: string;
      readonly attribute: string;
      readonly path: string;
      readonly within: readonly string[];
    }
  | { readonly kind: 'code'; readonly within: readonly string[] };

/** A string literal, or one static part of a template literal. */
export interface TsString {
  readonly text: string;
  readonly line: number;
  readonly owner: TsOwner;
  /** The part starts straight after an interpolation (`${a}rest`): its first token is partial. */
  readonly openStart: boolean;
  /** The part runs straight into an interpolation (`ml-${n}`): its last token is partial. */
  readonly openEnd: boolean;
}

/** One object-literal key. */
export interface TsObjectKey {
  readonly key: string;
  /** The value, when it is a string literal; otherwise `null`. */
  readonly value: string | null;
  readonly line: number;
  readonly owner: TsOwner;
  /** The object is a style: a `style` attribute, a `CSSProperties`, or a const a `style` names. */
  readonly style: boolean;
}

/** One write to an element's inline style. */
export interface TsStyleWrite {
  readonly kind: 'assign' | 'setProperty' | 'cssText';
  readonly property: string;
  /** The written value, when it is a string literal; otherwise `null`. */
  readonly value: string | null;
  readonly line: number;
  readonly owner: TsOwner;
}

/** Everything guard j reads from one file. */
export interface TsSource {
  readonly strings: readonly TsString[];
  readonly keys: readonly TsObjectKey[];
  readonly styleWrites: readonly TsStyleWrite[];
}

/** A file that does not parse. Its message names the file, line and column. */
export class TsParseError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'TsParseError';
  }
}

type JsxTagged = ts.JsxElement | ts.JsxSelfClosingElement;

const isBoundary = (node: ts.Node): boolean =>
  ts.isSourceFile(node) || ts.isFunctionLike(node) || ts.isClassLike(node);

/** The compiler's syntax errors for a file. Throws if the (non-public) field has moved. */
function syntaxErrors(source: ts.SourceFile): readonly ts.Diagnostic[] {
  const found: unknown = (source as unknown as { parseDiagnostics?: unknown }).parseDiagnostics;
  if (!Array.isArray(found)) {
    throw new Error(
      'ts-source: sourceFile.parseDiagnostics is missing — the TypeScript API moved; update syntaxErrors() in src/guards/ts-source.ts',
    );
  }
  return found as ts.Diagnostic[];
}

const literalText = (node: ts.Node | undefined): string | null =>
  node && (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) ? node.text : null;

const isStyleAccess = (node: ts.Node): boolean =>
  ts.isPropertyAccessExpression(node) && node.name.text === 'style';

const mentionsCssProperties = (type: ts.TypeNode | undefined, source: ts.SourceFile): boolean =>
  type !== undefined && /\bCSSProperties\b/.test(type.getText(source));

/** Calls whose object arguments' keys are class names. */
const CLASS_COMPOSERS: ReadonlySet<string> = new Set(['cn', 'clsx']);

/** The object is an argument of `cn()` / `clsx()`, through arrays, `( )`, `?:`, `&&`, `||`, `??`. */
function isClassComposition(object: ts.ObjectLiteralExpression): boolean {
  let n: ts.Node = object.parent;
  while (
    ts.isParenthesizedExpression(n) ||
    ts.isArrayLiteralExpression(n) ||
    ts.isConditionalExpression(n) ||
    (ts.isBinaryExpression(n) &&
      [
        ts.SyntaxKind.AmpersandAmpersandToken,
        ts.SyntaxKind.BarBarToken,
        ts.SyntaxKind.QuestionQuestionToken,
      ].includes(n.operatorToken.kind))
  )
    n = n.parent;
  return (
    ts.isCallExpression(n) &&
    ts.isIdentifier(n.expression) &&
    CLASS_COMPOSERS.has(n.expression.text)
  );
}

/** The binding name declares `text` (`s`, `{ s }`, `[s]`). */
function binds(name: ts.BindingName, text: string): boolean {
  if (ts.isIdentifier(name)) return name.text === text;
  return name.elements.some((e) => !ts.isOmittedExpression(e) && binds(e.name, text));
}

/** The declaration an identifier resolves to by lexical scope, if it is a variable. */
function resolveVariable(id: ts.Identifier): ts.VariableDeclaration | undefined {
  const text = id.text;
  const inList = (list: ts.VariableDeclarationList): ts.VariableDeclaration | null | undefined => {
    const d = list.declarations.find((x) => binds(x.name, text));
    return d === undefined ? undefined : ts.isIdentifier(d.name) ? d : null;
  };
  for (let n: ts.Node | undefined = id.parent; n; n = n.parent) {
    if (ts.isFunctionLike(n) && n.parameters.some((p) => binds(p.name, text))) return undefined;
    if (ts.isCatchClause(n) && n.variableDeclaration && binds(n.variableDeclaration.name, text))
      return undefined;
    if (
      (ts.isForStatement(n) || ts.isForOfStatement(n) || ts.isForInStatement(n)) &&
      n.initializer &&
      ts.isVariableDeclarationList(n.initializer)
    ) {
      const found = inList(n.initializer);
      if (found !== undefined) return found ?? undefined;
    }
    if (ts.isBlock(n) || ts.isSourceFile(n) || ts.isModuleBlock(n) || ts.isCaseOrDefaultClause(n)) {
      for (const st of n.statements) {
        if (ts.isVariableStatement(st)) {
          const found = inList(st.declarationList);
          if (found !== undefined) return found ?? undefined;
        } else if (
          (ts.isFunctionDeclaration(st) || ts.isClassDeclaration(st)) &&
          st.name?.text === text
        )
          return undefined;
      }
    }
  }
  return undefined;
}

/** Read one file. Throws `TsParseError` if it has syntax errors. */
export function parseTs(fileName: string, text: string): TsSource {
  const kind = fileName.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS;
  const source = ts.createSourceFile(fileName, text, ts.ScriptTarget.Latest, true, kind);
  const [first] = syntaxErrors(source);
  if (first) {
    const at = source.getLineAndCharacterOfPosition(first.start ?? 0);
    const message = ts.flattenDiagnosticMessageText(first.messageText, ' ');
    throw new TsParseError(
      `${fileName}:${at.line + 1}:${at.character + 1} ${message} — guard j cannot read this file`,
    );
  }

  const lineOf = (node: ts.Node): number =>
    source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1;

  const within = (node: ts.Node): string[] => {
    const chain: string[] = [];
    for (let n: ts.Node | undefined = node.parent; n; n = n.parent) {
      if (ts.isVariableDeclaration(n) && ts.isIdentifier(n.name)) {
        const list = n.parent;
        const keyword = ts.isVariableDeclarationList(list)
          ? list.flags & ts.NodeFlags.Const
            ? 'const'
            : list.flags & ts.NodeFlags.Let
              ? 'let'
              : 'var'
          : 'const';
        chain.unshift(`${keyword} ${n.name.text}`);
      } else if (ts.isFunctionDeclaration(n) && n.name) chain.unshift(`function ${n.name.text}`);
      else if (ts.isClassDeclaration(n) && n.name) chain.unshift(`class ${n.name.text}`);
      else if (ts.isMethodDeclaration(n) && ts.isIdentifier(n.name))
        chain.unshift(`method ${n.name.text}`);
    }
    return chain;
  };

  // Every JSX element with its nearest JSX element ancestor, to name same-tag siblings.
  const tagOf = (el: JsxTagged): string =>
    (ts.isJsxElement(el) ? el.openingElement.tagName : el.tagName).getText(source);
  const jsxParentOf = (el: JsxTagged): ts.Node => {
    for (let n: ts.Node | undefined = el.parent; n; n = n.parent) {
      if (ts.isJsxElement(n) || isBoundary(n)) return n;
    }
    return source;
  };
  const elements: JsxTagged[] = [];
  const collect = (node: ts.Node): void => {
    if (ts.isJsxElement(node) || ts.isJsxSelfClosingElement(node)) elements.push(node);
    ts.forEachChild(node, collect);
  };
  collect(source);
  const step = (el: JsxTagged): string => {
    const parent = jsxParentOf(el);
    const tag = tagOf(el);
    const twins = elements.filter((x) => jsxParentOf(x) === parent && tagOf(x) === tag);
    return twins.length > 1 ? `${tag}:${twins.indexOf(el) + 1}` : tag;
  };
  const pathOf = (el: JsxTagged): string => {
    const parent = jsxParentOf(el);
    return ts.isJsxElement(parent) ? `${pathOf(parent)}>${step(el)}` : step(el);
  };

  const ownerOf = (node: ts.Node): TsOwner => {
    for (let n: ts.Node | undefined = node.parent; n; n = n.parent) {
      if (ts.isJsxAttribute(n)) {
        const opening = n.parent.parent;
        const el: JsxTagged = ts.isJsxOpeningElement(opening) ? opening.parent : opening;
        return {
          kind: 'jsx',
          tag: tagOf(el),
          attribute: n.name.getText(source),
          path: pathOf(el),
          within: within(el),
        };
      }
      if (
        isBoundary(n) &&
        !ts.isSourceFile(n) &&
        !ts.isArrowFunction(n) &&
        !ts.isFunctionExpression(n)
      )
        break;
    }
    return { kind: 'code', within: within(node) };
  };

  // The declarations a `style={name}` attribute resolves to: their objects are styles.
  const styleDeclarations = new Set<ts.VariableDeclaration>();
  const findStyleDeclarations = (node: ts.Node): void => {
    if (ts.isJsxAttribute(node) && node.name.getText(source) === 'style') {
      const expr =
        node.initializer && ts.isJsxExpression(node.initializer)
          ? node.initializer.expression
          : undefined;
      const declaration = expr && ts.isIdentifier(expr) ? resolveVariable(expr) : undefined;
      if (declaration) styleDeclarations.add(declaration);
    }
    ts.forEachChild(node, findStyleDeclarations);
  };
  findStyleDeclarations(source);

  const isStyleObject = (object: ts.ObjectLiteralExpression): boolean => {
    let n: ts.Node = object.parent;
    while (ts.isParenthesizedExpression(n)) n = n.parent;
    if (ts.isJsxExpression(n) && ts.isJsxAttribute(n.parent))
      return n.parent.name.getText(source) === 'style';
    if (
      (ts.isAsExpression(n) || ts.isSatisfiesExpression(n)) &&
      mentionsCssProperties(n.type, source)
    )
      return true;
    if (ts.isVariableDeclaration(n)) {
      return mentionsCssProperties(n.type, source) || styleDeclarations.has(n);
    }
    return false;
  };

  const strings: TsString[] = [];
  const keys: TsObjectKey[] = [];
  const styleWrites: TsStyleWrite[] = [];
  const pushString = (node: ts.Node, value: string, openStart: boolean, openEnd: boolean): void => {
    strings.push({ text: value, line: lineOf(node), owner: ownerOf(node), openStart, openEnd });
  };
  const isNameOrSpecifier = (node: ts.Node): boolean => {
    const p = node.parent;
    return (
      ((ts.isImportDeclaration(p) || ts.isExportDeclaration(p)) && p.moduleSpecifier === node) ||
      ts.isExternalModuleReference(p) ||
      ((ts.isPropertyAssignment(p) || ts.isPropertySignature(p) || ts.isMethodDeclaration(p)) &&
        p.name === node)
    );
  };

  const visit = (node: ts.Node): void => {
    if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
      if (!isNameOrSpecifier(node)) pushString(node, node.text, false, false);
    } else if (ts.isTemplateHead(node)) pushString(node, node.text, false, true);
    else if (ts.isTemplateMiddle(node)) pushString(node, node.text, true, true);
    else if (ts.isTemplateTail(node)) pushString(node, node.text, true, false);
    else if (ts.isObjectLiteralExpression(node)) {
      const style = isStyleObject(node);
      const classes = isClassComposition(node);
      for (const prop of node.properties) {
        const name =
          ts.isPropertyAssignment(prop) || ts.isShorthandPropertyAssignment(prop)
            ? prop.name
            : undefined;
        if (!name || ts.isComputedPropertyName(name) || ts.isPrivateIdentifier(name)) continue;
        if (classes) {
          pushString(name, name.text, false, false);
          continue;
        }
        const value = ts.isPropertyAssignment(prop) ? literalText(prop.initializer) : null;
        keys.push({ key: name.text, value, line: lineOf(prop), owner: ownerOf(prop), style });
      }
    } else if (
      ts.isBinaryExpression(node) &&
      node.operatorToken.kind === ts.SyntaxKind.EqualsToken
    ) {
      const left = node.left;
      let property: string | null = null;
      if (ts.isPropertyAccessExpression(left) && isStyleAccess(left.expression))
        property = left.name.text;
      if (ts.isElementAccessExpression(left) && isStyleAccess(left.expression))
        property = literalText(left.argumentExpression);
      if (property !== null) {
        const kind = property === 'cssText' ? 'cssText' : 'assign';
        styleWrites.push({
          kind,
          property,
          value: literalText(node.right),
          line: lineOf(node),
          owner: ownerOf(node),
        });
      }
    } else if (
      ts.isCallExpression(node) &&
      ts.isPropertyAccessExpression(node.expression) &&
      node.expression.name.text === 'setProperty' &&
      isStyleAccess(node.expression.expression)
    ) {
      const property = literalText(node.arguments[0]);
      if (property !== null) {
        styleWrites.push({
          kind: 'setProperty',
          property,
          value: literalText(node.arguments[1]),
          line: lineOf(node),
          owner: ownerOf(node),
        });
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return { strings, keys, styleWrites };
}
