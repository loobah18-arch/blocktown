import React from 'react';
import { Composition } from 'remotion';
import { RobloxStory } from './RobloxStory';
import voiceData from './voice.json';

const FPS = 30;
const totalFrames = Math.ceil((voiceData.total + 0.6) * FPS);

export const Root: React.FC = () => {
  return (
    <Composition
      id="RobloxStory"
      component={RobloxStory}
      durationInFrames={totalFrames}
      fps={FPS}
      width={1080}
      height={1920}
    />
  );
};
