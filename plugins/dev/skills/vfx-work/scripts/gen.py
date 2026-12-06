# Local image batch (diffusers): gen.py <z|k> <list.json> <out dir> [variants]
# z = Z-Image-Turbo, k = FLUX.2 klein 4B (items may add "image": [reference paths] to edit from them)
# list.json: [{"name": "...", "prompt": "...", "seed": 0, "width": 1024, "height": 1024}]
import json, sys, pathlib
import torch
from PIL import Image
from diffusers import ZImagePipeline, Flux2KleinPipeline

kind = sys.argv[1]
items = json.loads(pathlib.Path(sys.argv[2]).read_text(encoding="utf-8"))
out = pathlib.Path(sys.argv[3]); out.mkdir(parents=True, exist_ok=True)
variants = int(sys.argv[4]) if len(sys.argv) > 4 else 1
models = pathlib.Path(__file__).parent / "model"

if kind == "z":
    pipe = ZImagePipeline.from_pretrained(models / "Z-Image-Turbo", torch_dtype=torch.bfloat16)
    steps, guidance = 9, 0.0
else:
    pipe = Flux2KleinPipeline.from_pretrained(models / "FLUX.2-klein-4B", torch_dtype=torch.bfloat16)
    steps, guidance = 4, 1.0
pipe.enable_model_cpu_offload()

for item in items:
    extra = {}
    if kind == "k" and item.get("image"):
        extra["image"] = [Image.open(p).convert("RGB") for p in item["image"]]
    images = pipe(
        prompt=item["prompt"],
        width=item.get("width", 1024),
        height=item.get("height", 1024),
        num_inference_steps=steps,
        guidance_scale=guidance,
        num_images_per_prompt=variants,
        generator=torch.Generator("cuda").manual_seed(item.get("seed", 0)),
        **extra,
    ).images
    for i, img in enumerate(images, 1):
        img.save(out / f"{item['name']}_{i}.png")
    print(item["name"], flush=True)
