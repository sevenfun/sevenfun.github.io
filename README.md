# sevenfun

Seven tiny games in one page.

**Play: https://sevenfun.github.io**

1. **Quick press**: median reaction time over five tries
2. **Echo**: repeat a growing sequence of shapes
3. **Number order**: press 1 to 16 in order
4. **Ink match**: does the ink colour match the word?
5. **Slide**: a 3 by 3 sliding puzzle that can always be solved
6. **Target sum**: pick tiles that add up to the target
7. **Dodge**: slip through the gaps as the rows speed up

All seven work with a keyboard or by touch. Best scores are saved in your browser and nowhere else. There are no dependencies, ads, tracking or accounts.

## Limits

- Reaction times include the delay of your screen, keyboard or touch panel, so compare them only on the same device.
- Ink match needs you to tell blue, orange, black and pink apart.
- Dodge and Echo are visual and don't have a screen reader version.

## Develop

```sh
npm test        # needs Node 20 or later
npm start       # http://localhost:8000
```

The rules are in `core.js`, which has no DOM code and takes a random number function so tests can be repeated. The screens are in `app.js`.

## License

MIT
