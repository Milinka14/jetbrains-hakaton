import { createRoot } from 'react-dom/client';
import { Phone } from './Phone.tsx';
import { Screen } from './Screen.tsx';
import '@fontsource/inter/400.css';
import '@fontsource/inter/700.css';
import '@fontsource/jetbrains-mono/400.css';
import '@fontsource/jetbrains-mono/700.css';
import './styles.css';
import './room.css';
import './screen.css';

createRoot(document.getElementById('root')!).render(location.pathname === '/screen' ? <Screen /> : <Phone />);
