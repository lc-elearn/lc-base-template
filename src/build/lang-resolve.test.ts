import { describe, expect, it } from 'vitest';
import { loadCldr } from './cldr-data';
import { ambiguousLanguages, inferLikelyScript, parseTag, resolveLanguage } from './lang-resolve';

const cldr = loadCldr();

const ok = (tag: string) => {
  const r = resolveLanguage(cldr, tag);
  if (!r.ok) throw new Error(r.error);
  return r;
};
const err = (tag: string) => {
  const r = resolveLanguage(cldr, tag);
  if (r.ok) throw new Error(`${tag} resolved to ${r.script}`);
  return r.error;
};

describe('loadCldr', () => {
  it('reads the pinned version', () => {
    expect(cldr.version).toBe('49.0.0');
  });
  it('knows which scripts are right to left', () => {
    expect(cldr.rtlScripts.has('Arab')).toBe(true);
    expect(cldr.rtlScripts.has('Hebr')).toBe(true);
    expect(cldr.rtlScripts.has('Latn')).toBe(false);
    expect(cldr.knownScripts.has('Guru')).toBe(true);
  });
  it("keeps CLDR's YES, NO and UNKNOWN apart: unknown is neither direction", () => {
    expect(cldr.ltrScripts.has('Latn')).toBe(true);
    expect(cldr.ltrScripts.has('Arab')).toBe(false);
    for (const s of ['Zyyy', 'Zinh', 'Zzzz', 'Brai']) {
      expect(cldr.knownScripts.has(s)).toBe(true);
      expect(cldr.rtlScripts.has(s)).toBe(false);
      expect(cldr.ltrScripts.has(s)).toBe(false);
    }
  });
  it('reads aliases with every subtag of their replacement', () => {
    expect(cldr.languageAlias.sh).toBe('sr-Latn');
    expect(cldr.languageAlias.prs).toBe('fa-AF');
  });
});

describe('parseTag', () => {
  it('accepts language[-Script][-REGION] and normalises case', () => {
    expect(parseTag('PA-arab-pk')).toEqual({
      ok: true,
      language: 'pa',
      script: 'Arab',
      region: 'PK',
    });
    expect(parseTag('es-419')).toEqual({ ok: true, language: 'es', region: '419' });
  });

  it.each(['', 'a', 'ar_EG', 'ar--EG', 'ar-EG-', 'ar-E', 'toolonglanguage'])(
    'rejects %j as not well-formed BCP 47',
    (tag) => {
      const r = parseTag(tag);
      expect(r.ok).toBe(false);
      if (!r.ok) expect(r.error).toMatch(/is not a well-formed BCP 47 language tag/);
    },
  );

  it.each([
    ['ar-Arabic', 'a variant'],
    ['sl-rozaj', 'a registered variant'],
    ['zh-yue', 'an extended language'],
    ['ar-u-nu-arab', 'an extension'],
    ['ar-EG-x-foo', 'private use'],
    ['x-foo', 'private use alone'],
  ])('rejects %j (%s) as well-formed but not a form the course accepts', (tag) => {
    const r = parseTag(tag);
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.error).toMatch(/is well-formed BCP 47, but the course accepts only/);
      expect(r.error).not.toMatch(/not a well-formed/);
    }
  });
});

describe('ambiguousLanguages (generated from the data)', () => {
  const ambiguous = ambiguousLanguages(cldr);

  it('is the CLDR 49 list, without und', () => {
    expect([...ambiguous.keys()].sort()).toEqual(
      ['az', 'ha', 'kk', 'ku', 'ky', 'mey', 'ms', 'pa', 'sd', 'tg', 'ug', 'uz'].sort(),
    );
  });
  it('leaves out und, whose keys span many languages', () => {
    expect(cldr.likely['und-PK']).toBe('ur-Arab-PK');
    expect(ambiguous.has('und')).toBe(false);
  });
  it('excludes languages whose scripts share a direction', () => {
    expect(ambiguous.has('sr')).toBe(false);
    expect(ambiguous.has('ar')).toBe(false);
  });
  it('names the scripts of each', () => {
    expect(ambiguous.get('pa')).toEqual(['Arab', 'Guru']);
  });
});

describe('inferLikelyScript is raw CLDR, no policy', () => {
  it('answers pa with Guru, as CLDR does', () => {
    expect(inferLikelyScript(cldr, 'pa')).toBe('Guru');
  });
  it('uses a regional entry when there is one, else the bare language', () => {
    expect(inferLikelyScript(cldr, 'pa', 'PK')).toBe('Arab');
    expect(inferLikelyScript(cldr, 'pa', 'GB')).toBe('Guru');
  });
  it('answers und and sr as CLDR has them', () => {
    expect(inferLikelyScript(cldr, 'und')).toBe('Latn');
    expect(inferLikelyScript(cldr, 'sr')).toBe('Cyrl');
  });
});

describe('resolveLanguage — policy', () => {
  it.each([
    ['ar', 'Arab', 'rtl'],
    ['fa', 'Arab', 'rtl'],
    ['ur', 'Arab', 'rtl'],
    ['he', 'Hebr', 'rtl'],
    ['ar-EG', 'Arab', 'rtl'],
    ['ur-IN', 'Arab', 'rtl'],
    ['fa-AF', 'Arab', 'rtl'],
    ['pa-Guru', 'Guru', 'ltr'],
    ['pa-Arab', 'Arab', 'rtl'],
    ['pa-PK', 'Arab', 'rtl'],
    ['az-Latn', 'Latn', 'ltr'],
    ['az-IR', 'Arab', 'rtl'],
    ['ar-Latn', 'Latn', 'ltr'],
    ['sr', 'Cyrl', 'ltr'],
    ['en', 'Latn', 'ltr'],
    ['es', 'Latn', 'ltr'],
    ['es-419', 'Latn', 'ltr'],
    ['de', 'Latn', 'ltr'],
    ['fr', 'Latn', 'ltr'],
    ['ru', 'Cyrl', 'ltr'],
    ['el', 'Grek', 'ltr'],
  ])('%s → %s %s', (tag, script, dir) => {
    expect(ok(tag)).toEqual({ ok: true, tag, script, dir });
  });

  it.each(['pa', 'az', 'uz', 'sd', 'ms', 'pa-GB'])(
    '%s is direction-ambiguous and asks for a script',
    (tag) => {
      expect(err(tag)).toMatch(/explicit script/);
    },
  );

  it('runs the ambiguity check before the bare fallback (pa-GB has no regional entry)', () => {
    expect(inferLikelyScript(cldr, 'pa', 'GB')).toBe('Guru');
    expect(err('pa-GB')).toMatch(/\(pa-Arab or pa-Guru\)/);
  });

  it.each(['und', 'und-Arab', 'und-PK'])('rejects %s as undetermined', (tag) => {
    expect(err(tag)).toMatch(/"und" means undetermined/);
  });

  it('passes the parser errors through, naming the tag', () => {
    expect(err('ar_EG')).toMatch(/"ar_EG" is not a well-formed/);
    expect(err('ar-Arabic')).toMatch(/"ar-Arabic" is well-formed BCP 47, but/);
  });

  it('rejects an unknown script subtag and an unknown language', () => {
    expect(err('ar-Zzzx')).toMatch(/unknown script "Zzzx"/);
    expect(err('qqq')).toMatch(/not in the pinned CLDR data/);
  });

  it('never falls back to LTR on failure', () => {
    expect(resolveLanguage(cldr, 'pa')).not.toHaveProperty('dir');
  });
});

describe('resolveLanguage — a script of unknown direction is rejected, never guessed', () => {
  it.each(['ar-Zyyy', 'fa-Zinh', 'he-Zzzz', 'en-Brai'])('%s', (tag) => {
    expect(err(tag)).toMatch(/direction is unknown/);
  });
});

describe('resolveLanguage — aliases keep every subtag', () => {
  it.each([
    ['iw', 'he', 'Hebr', 'rtl'],
    ['prs', 'fa-AF', 'Arab', 'rtl'],
    ['sh', 'sr-Latn', 'Latn', 'ltr'],
    ['sh-ME', 'sr-Latn-ME', 'Latn', 'ltr'],
    ['sh-Cyrl', 'sr-Cyrl', 'Cyrl', 'ltr'],
    ['prs-IR', 'fa-IR', 'Arab', 'rtl'],
  ])('%s → %s (%s, %s)', (written, tag, script, dir) => {
    expect(resolveLanguage(cldr, written)).toEqual({ ok: true, tag, script, dir });
  });

  it('would have given Cyrl for sh had the alias lost its script', () => {
    expect(inferLikelyScript(cldr, 'sr')).toBe('Cyrl');
    expect(ok('sh').script).toBe('Latn');
  });

  it('reports a replacement the course cannot write', () => {
    const fake = { ...cldr, languageAlias: { ...cldr.languageAlias, qaa: 'en-x-test' } };
    const r = resolveLanguage(fake, 'qaa');
    expect(r).toEqual({
      ok: false,
      error: '"qaa": CLDR replaces "qaa" with "en-x-test", which the course cannot use',
    });
  });
});
