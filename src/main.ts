import { runGallery } from './render/gallery';

const canvas = document.getElementById('game') as HTMLCanvasElement;
if (location.search.includes('gallery')) {
  runGallery(canvas);
}
