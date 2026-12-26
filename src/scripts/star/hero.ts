/** Puts the star into the hero of the home page. */
import type { Scene } from './marks.ts';
import { animate } from './motion.ts';
import { roomOf, sceneOf } from './room.ts';
import { starPose } from './star.ts';
import { cutWords, makeStory, type Story } from './word.ts';

/** Topics and names in turn. It starts in the middle of the topics, because the first words say less. */
const readWords = (): string[] => {
  const read = (selector: string): string[] => cutWords([...document.querySelectorAll(selector)].map(({ textContent }) => textContent));
  const [marked, names] = [[...read('.intro em'), ...read('.intro strong')], read('.intro a')];
  const start = Math.floor(marked.length / 5);
  const topics = [...marked.slice(start), ...marked.slice(0, start)];
  return topics.flatMap((topic, index) => [topic, ...names.slice(index, index + 1)]).concat(names.slice(topics.length));
};

const stage = document.querySelector<HTMLElement>('[data-star]');
if (stage) {
  const words = readWords();
  let story: Story | undefined;
  const scene = (canvas: HTMLCanvasElement): Scene => {
    const { offsetLeft: left, offsetTop: top, clientHeight: height } = canvas;
    const room = roomOf(stage.clientWidth, top + height);
    if (story) story.fit(room);
    else story = makeStory(room, words);
    return sceneOf(room, starPose(story), left, top);
  };
  animate({
    stage,
    scene,
    isInView: ({ top, bottom }) => bottom > 0 && top < innerHeight,
    isBusy: (time) => story?.isBusy(time) ?? false,
  });
}
