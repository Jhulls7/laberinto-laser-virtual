import './styles.css';
import { AppController } from './app/AppController';

const root = document.querySelector<HTMLElement>('#app');
if (!root) throw new Error('No se encontró el contenedor principal.');

const app = new AppController(root);
window.addEventListener('beforeunload', () => app.destroy(), { once: true });
