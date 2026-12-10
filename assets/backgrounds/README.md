# Background library

Place bundled background images directly in this folder, alongside `manifest.js`.

Add one entry to `manifest.js` for each image:

```js
{
  name: 'Aurora over the mountains',
  category: 'Landscape',
  tags: ['night', 'blue', 'nature'],
  src: 'assets/backgrounds/aurora.webp'
}
```

Use a short, descriptive, lowercase filename; prefer WebP or optimized JPEG. The optional
`thumbnail` field can point to a smaller preview image in this same folder. Paths are
relative to `index.html` and use forward slashes. The selector reads this manifest, so
adding a file alone is not enough: register it here as well.

To choose the wallpaper used on first launch and after reset, set `default: true` on
one manifest entry. Keep only one default entry. Existing user-selected wallpapers
remain saved and take priority over this project default.
