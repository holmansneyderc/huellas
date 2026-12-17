import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import './firebase.tsx'
createRoot(document.getElementById('root')!).render(<App />);
