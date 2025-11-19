import React from 'react';
import PacManGame from './components/PacManGame';

const App: React.FC = () => {
  return (
    <div className="min-h-screen bg-black flex items-center justify-center p-4 bg-[radial-gradient(circle_at_center,_var(--tw-gradient-stops))] from-gray-900 via-black to-black">
      <PacManGame />
    </div>
  );
};

export default App;
