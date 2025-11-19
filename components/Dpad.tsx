import React from 'react';
import { ArrowUp, ArrowDown, ArrowLeft, ArrowRight } from 'lucide-react';
import { Direction } from '../types';

interface DpadProps {
  onDirectionChange: (dir: Direction) => void;
}

const Dpad: React.FC<DpadProps> = ({ onDirectionChange }) => {
  const btnClass = "p-4 bg-gray-800/80 rounded-full active:bg-yellow-500 active:text-black transition-colors touch-manipulation backdrop-blur-sm border border-gray-700 shadow-lg";

  return (
    <div className="grid grid-cols-3 gap-2 mt-4 select-none pointer-events-auto">
      <div />
      <button 
        className={btnClass}
        onPointerDown={(e) => { e.preventDefault(); onDirectionChange(Direction.UP); }}
        aria-label="Up"
      >
        <ArrowUp size={24} />
      </button>
      <div />
      
      <button 
        className={btnClass}
        onPointerDown={(e) => { e.preventDefault(); onDirectionChange(Direction.LEFT); }}
        aria-label="Left"
      >
        <ArrowLeft size={24} />
      </button>
      <div className="w-12 h-12 rounded-full bg-gray-900/50" />
      <button 
        className={btnClass}
        onPointerDown={(e) => { e.preventDefault(); onDirectionChange(Direction.RIGHT); }}
        aria-label="Right"
      >
        <ArrowRight size={24} />
      </button>

      <div />
      <button 
        className={btnClass}
        onPointerDown={(e) => { e.preventDefault(); onDirectionChange(Direction.DOWN); }}
        aria-label="Down"
      >
        <ArrowDown size={24} />
      </button>
      <div />
    </div>
  );
};

export default Dpad;
