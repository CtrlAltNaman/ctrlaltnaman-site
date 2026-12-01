// The only hand-written inline script on the site. It must run in <head>,
// before first paint, so the page never flashes the wrong theme; it also adds
// the "js" class that reveals controls which need JavaScript.
// astro.config.mjs hashes this exact string into the Content-Security-Policy,
// so editing it here keeps the policy in sync automatically.
export const THEME_INIT =
  "(function(){var d=document.documentElement;d.classList.add('js');var t=null;try{t=localStorage.getItem('can-theme')}catch(e){}if(t!=='light'&&t!=='dark'){t=window.matchMedia&&matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'}d.dataset.theme=t})();";
