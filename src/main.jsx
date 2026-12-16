import React from 'react';
import ReactDOM from 'react-dom/client';
import Chat from './Chat';

function App() {
  return (
    <div>
      <Chat />
    </div>
  );
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
