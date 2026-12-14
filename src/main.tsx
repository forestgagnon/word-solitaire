import { render } from 'preact';
import { App } from './app/App';
import './styles/app.css';
import './styles/update-notice.css';

render(<App />, document.getElementById('app')!);
