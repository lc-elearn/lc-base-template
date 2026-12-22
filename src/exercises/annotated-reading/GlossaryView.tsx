/**
 * GlossaryView.tsx — every hover word of the text at once (R3), read from the same cards. A card's
 * language is its own `lang`, else the course's, as on the card itself.
 */
import { LangProvider } from '@/components/lang/LangProvider';
import { TitleText } from '@/components/lang/TitleText';
import { TARGET_LANG } from '@/lib/lang';
import { useHoverCard } from '@/lo/rich-text/hover/hover-context';
import { RichText } from '@/lo/rich-text/RichText';
import type { GlossaryWord } from './annotated-text';

function GlossaryItem({ target, word }: GlossaryWord) {
  const card = useHoverCard(target);
  if (card === undefined) return null;
  const lang = card.lang ?? TARGET_LANG;
  return (
    <LangProvider lang={lang}>
      <dt lang={card.title === undefined ? TARGET_LANG : lang}>
        {card.title === undefined ? word : <CardTitle title={card.title} />}
      </dt>
      {card.content.map((nodes, index) => (
        <dd key={index} lang={lang}>
          <RichText nodes={nodes} />
        </dd>
      ))}
    </LangProvider>
  );
}

type CardTitleProps = { title: NonNullable<ReturnType<typeof useHoverCard>>['title'] & {} };

/** A plain title keeps its card's language; a segmented one marks its own. */
function CardTitle({ title }: CardTitleProps) {
  return typeof title === 'string' ? title : <TitleText value={title} />;
}

export function GlossaryView({ words }: { words: readonly GlossaryWord[] }) {
  return (
    <dl className="annotated-reading-glossary">
      {words.map((entry) => (
        <GlossaryItem key={entry.target} {...entry} />
      ))}
    </dl>
  );
}
