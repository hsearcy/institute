(function (root, factory) {
  const data = factory();
  if (typeof module === 'object' && module.exports) module.exports = data;
  else root.POC_MANIFEST = data;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  return [
    {
      id: '01-pixel-hd2d',
      file: '01-pixel-hd2d.js',
      shortName: 'HD-2D Pixel',
      title: '01 · HD-2D Pixel Diorama',
      subtitle: 'Crisp pixel-art 3D Gaussian splats, body-colored contours & sunlit meadow turf',
      inspiration: 'Octopath Traveler × DS-era Pokémon in live 3D',
      tech: 'pixelSize 2 · colored contours · K.pixel turf & grass edges · Bayer dither',
      hudTheme: 'retro',
      cliFlags: ['--colored', '--w', '640', '--h', '400'],
      renderOpts: { width: 320, height: 200, colored: true, pixelated: true }
    },
    {
      id: '02-gouache-storybook',
      file: '02-gouache-storybook.js',
      shortName: 'Gouache Meadow',
      title: '02 · Painted Gouache Meadow',
      subtitle: 'Curvature-aligned gouache & bristle brushstrokes that travel with every animated pose',
      inspiration: 'Studio Ghibli × Yoshi’s Island hand-painted miniature',
      tech: 'K.surfaceBrush gouache/bristle · continuous coverage · ultramarine & ochre',
      hudTheme: 'storybook',
      cliFlags: ['--w', '800', '--h', '500'],
      renderOpts: { width: 800, height: 500, colored: false, pixelated: false }
    },
    {
      id: '03-crystal-faceted',
      file: '03-crystal-faceted.js',
      shortName: 'Faceted Jewel',
      title: '03 · Faceted Jewel-Craft',
      subtitle: 'Sculptural flat-shaded low-poly SDF planes, crisp foliage triangles & glowing crystal cores',
      inspiration: 'Monument Valley × Pokémon Quest modern indie 3D',
      tech: 'K.facets dualContour/surfaceNets · K.surfacePatches petals · stepped bands',
      hudTheme: 'crystal',
      cliFlags: ['--w', '800', '--h', '500'],
      renderOpts: { width: 800, height: 500, colored: false, pixelated: false }
    },
    {
      id: '04-manga-halftone',
      file: '04-manga-halftone.js',
      shortName: 'Anime Halftone',
      title: '04 · Anime Halftone Print',
      subtitle: 'Registered comic ink plates, analytic halftone dots & explosive energy vortex streaks',
      inspiration: 'Spider-Verse × Pokémon Battle Manga pop-art',
      tech: 'K.screenPrint multi-plate halftone · K.frameSplats energy streaks & vortex',
      hudTheme: 'manga',
      cliFlags: ['--w', '800', '--h', '500'],
      renderOpts: { width: 800, height: 500, colored: false, pixelated: false }
    },
    {
      id: '05-plush-toybox',
      file: '05-plush-toybox.js',
      shortName: 'Plush Toybox',
      title: '05 · Cozy Plush & Felt Toybox',
      subtitle: 'Fluffy fur coats, soft wax-clay accents & raised stitched yarn craft-tabletop arena',
      inspiration: 'Yoshi’s Woolly World × collectible toy-shelf diorama',
      tech: 'K.look.fur · K.look.wax · K.textile stitched arena · warm golden lamp',
      hudTheme: 'toybox',
      cliFlags: ['--colored', '--w', '720', '--h', '450'],
      renderOpts: { width: 540, height: 338, colored: true, pixelated: false }
    },
    {
      id: '06-starlight-arcane',
      file: '06-starlight-arcane.js',
      shortName: 'Starlight Neon',
      title: '06 · Starlight Neon & Crystal',
      subtitle: 'Bioluminescent twilight arena with translucent jelly/glass elemental bodies & arcane fireflies',
      inspiration: 'Luminous boss-arena fantasy with high-contrast elemental glow',
      tech: 'K.look.jelly · K.look.glass · emissive runes · twilight fog & firefly flow',
      hudTheme: 'arcane',
      cliFlags: ['--colored', '--w', '720', '--h', '450'],
      renderOpts: { width: 540, height: 338, colored: true, pixelated: false }
    },
    {
      id: '07-inkwell-painterly',
      file: '07-inkwell-painterly.js',
      shortName: 'Inkwell Living',
      title: '07 · Inkwell Living-World Fantasy',
      subtitle: 'Directly inspired by Silicon Jungle’s Inkwell video: windswept meadow grass, sculpted slate cliffs, glowing crystals & punchy elemental magic',
      inspiration: 'Silicon Jungle Inkwell × Tunic × Zelda painterly adventure',
      tech: 'K.surfaceBrush soft painterly blades & stone · glowing crystal/flame VFX · dusk horizon',
      hudTheme: 'inkwell',
      cliFlags: ['--w', '800', '--h', '500'],
      renderOpts: { width: 800, height: 500, colored: false, pixelated: false }
    }
  ];
});
