import { render } from 'preact';
import '@fontsource/pixelify-sans/latin-400.css';
import '@fontsource/pixelify-sans/latin-700.css';
import { App } from './app/App';
import './styles/app.css';
import './styles/rogue.css';
import './styles/fx.css';
import './styles/update-notice.css';

render(<App />, document.getElementById('app')!);
