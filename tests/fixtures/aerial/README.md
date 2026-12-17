# Real aerial photos for the detection tests

`parking-lot.png` is a small crop of a satellite photo of a parking lot (pan-sharpened RGB,
resampled to 0.30 m per pixel), from the **SpaceNet** dataset on the AWS Registry of Open Data. Where
it is doesn't matter to the tests and is left out on purpose.

- Source (credit required by the license): SpaceNet, https://spacenet.ai, imagery courtesy of
  Maxar Technologies.
- License: [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). This crop (contrast
  stretched for display, resampled) is shared under the same license.

`parking-lot.json` holds the hand labels used by `tests/e2e/detect.spec.ts`: the centres of
clearly visible cars, and boxes that hold no car (bare stalls, tree crowns, planters, a curb, a cart
corral).
