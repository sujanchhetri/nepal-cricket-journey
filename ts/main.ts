/** Entry point for the Nepal cricket journey page. */
import { startShare } from './share.js';
import { startCounters, startDeepLinks, startFilters, startReveal, startRoller } from './timeline.js';

document.documentElement.classList.add('js');
startFilters();
startReveal('.moment, .yr, .player');
startRoller();
startCounters();
startShare();
startDeepLinks();
