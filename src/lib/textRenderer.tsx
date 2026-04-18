import React, { useState } from 'react';
import { cn } from './utils';

const Spoiler = ({ children, key }: { children: React.ReactNode; key?: string | number }) => {
  const [revealed, setRevealed] = useState(false);
  return (
    <span 
      onClick={() => setRevealed(true)} 
      className={cn(
        "cursor-pointer rounded px-1 transition-all", 
        revealed ? "bg-white/10 text-inherit" : "bg-white/20 text-transparent blur-sm select-none hover:bg-white/30 hover:blur-none hover:text-white/50"
      )} 
      title={revealed ? "" : "Spoyleri gormek icin tikla"}
    >
      {children}
    </span>
  );
};

export const renderTextWithCosmetics = (text: string) => {
  if (!text) return null;
  const parts = text.split(/\|\|(.*?)\|\|/gs);
  return parts.flatMap((part, i) => {
    if (i % 2 === 1) {
      return [<Spoiler key={i}>{part}</Spoiler>];
    }
    
    // Split by URLs and identify images
    const urlRegex = /(https?:\/\/[^\s]+?\.(?:png|jpg|gif|webp|svg))/gi;
    const subParts = part.split(urlRegex);
    return subParts.map((sub, j) => {
      if (sub.match(urlRegex)) {
        return <img key={`${i}-${j}`} src={sub} alt="İfade" className="my-1 inline-block max-h-32 rounded object-contain" />;
      }
      return <span key={`${i}-${j}`}>{sub}</span>;
    });
  });
};
