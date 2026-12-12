import './style.css';
import { buildCompendium } from './domain/compendium';
import { buildRecipes } from './domain/rules';
import { buildGraph } from './domain/search';
import { mountApp } from './ui/app';

const compendium = buildCompendium();
const graph = buildGraph(compendium, buildRecipes(compendium));

const root = document.getElementById('app');
if (root) {
  mountApp(root, graph);
}
