# Other people's work in this folder

The face detection in `detect-faces.mjs` uses two trained models and one piece of adapted code. Both are under the MIT license, which allows use, copying and changes as long as the notice stays with them.

| File | What it is | From | License |
|---|---|---|---|
| `models/face_detection_yunet_2023mar.onnx` | YuNet, a small face detection network. Unchanged. | [OpenCV Zoo](https://github.com/opencv/opencv_zoo/tree/main/models/face_detection_yunet) | MIT, Copyright (c) 2020 Shiqi Yu |
| `models/facefinder.bin` | pico's trained face cascade. Unchanged; only renamed from `facefinder`. | [pico](https://github.com/nenadmarkus/pico) | MIT, Copyright (c) 2013 Nenad Markus |
| the pico functions in `detect-faces.mjs` | Reading the cascade and scoring a square of an image, adapted from `pico.js` | [picojs](https://github.com/nenadmarkus/picojs) | MIT, Nenad Markus |

The runtime that executes YuNet, `onnxruntime-node`, is not in this folder. It is installed separately (see `SKILL.md`) and is Microsoft's, under the MIT license.

Checksums of the model files as shipped (SHA-256):

```
8f2383e4dd3cfbb4553ea8718107fc0423210dc964f9f4280604804ed2552fa4  models/face_detection_yunet_2023mar.onnx
```

## MIT License

Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
