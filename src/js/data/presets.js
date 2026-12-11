// Gotowe paczki modów (Fabric). "slug" to adres moda na Modrinth, "q" to fraza zapasowa do wyszukania.
// Launcher sprawdza, czy każdy mod istnieje dla wersji gry i loadera z aktywnego profilu.
const optimization = [
  { slug: 'sodium', q: 'Sodium', note: 'Silnik renderowania: największy wzrost FPS' },
  { slug: 'lithium', q: 'Lithium', note: 'Optymalizacja logiki gry' },
  { slug: 'ferrite-core', q: 'FerriteCore', note: 'Mniejsze zużycie pamięci RAM' },
  { slug: 'modernfix', q: 'ModernFix', note: 'Szybszy start i mniej lagów' },
  { slug: 'immediatelyfast', q: 'ImmediatelyFast', note: 'Szybsze rysowanie interfejsu i tekstu' },
  { slug: 'entityculling', q: 'Entity Culling', note: 'Nie renderuje ukrytych encji' },
  { slug: 'moreculling', q: 'More Culling', note: 'Odcina kolejne niewidoczne elementy' },
  { slug: 'sodium-extra', q: 'Sodium Extra', note: 'Dodatkowe opcje do Sodium' },
  { slug: 'reeses-sodium-options', q: "Reese's Sodium Options", note: 'Czytelniejsze ustawienia wideo' },
  { slug: 'dynamic-fps', q: 'Dynamic FPS', note: 'Oszczędza zasoby, gdy okno jest w tle' },
  { slug: 'memoryleakfix', q: 'Memory Leak Fix', note: 'Naprawia wycieki pamięci' },
  { slug: 'krypton', q: 'Krypton', note: 'Szybsza obsługa sieci' },
  { slug: 'badoptimizations', q: 'BadOptimizations', note: 'Drobne optymalizacje renderowania' }
];
// Mody ze zdjęcia. Te bez pewnego adresu są wyszukiwane po nazwie i oznaczane jako "dopasowano".
const pvpOnly = [
  { slug: 'mouse-tweaks', q: 'Mouse Tweaks', note: 'Wygodniejszy ekwipunek' },
  { slug: 'no-hurt-cam', q: 'No Hurt Cam', note: 'Bez trzęsienia kamery po obrażeniach' },
  { slug: 'wavey-capes', q: 'Wavey Capes', note: 'Animowane peleryny' },
  { slug: 'better-hitboxes', q: 'Better Hitboxes' },
  { slug: 'tiertagger', q: 'TierTagger', note: 'Rangi PvP nad nickami' },
  { slug: 'ukulib', q: 'ukulib', note: 'Biblioteka dla innych modów' },
  { q: 'Highlighter' },
  { slug: 'totem-counter', q: 'Totem Counter', note: 'Licznik totemów' },
  { slug: 'simple-voice-chat', q: 'Simple Voice Chat', note: 'Czat głosowy w grze' },
  { q: "Hero's Anchor Optimizer" },
  { slug: 'optifine-capes-reborn', q: 'OptiFine Capes Reborn', note: 'Peleryny OptiFine' },
  { q: 'Crosshair Indicator' },
  { slug: 'custom-hud', q: 'Custom HUD', note: 'Własny HUD' },
  { q: 'NameProtect' },
  { q: 'Armor HUD', note: 'Pancerz na ekranie' }
];
export const presets = [
  { id: 'optimization', name: 'Optymalizacja', icon: '⚡', desc: 'Zestaw modów, które razem dają duży wzrost FPS i płynności, bez konfliktów.', mods: optimization },
  { id: 'pvp', name: 'PvP', icon: '⚔', desc: 'Mody PvP i interfejsu oraz cały zestaw z paczki Optymalizacja.', mods: [...pvpOnly, ...optimization] }
];
