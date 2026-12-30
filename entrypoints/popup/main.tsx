import { createRoot } from 'react-dom/client';
import { Popup } from './Popup';
import '../../src/panel/styles/theme.css';
import './popup.css';

document.documentElement.dataset.theme = matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
createRoot(document.getElementById('root')!).render(<Popup />);
