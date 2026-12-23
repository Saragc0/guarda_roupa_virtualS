import { Client, handle_file } from "@gradio/client";

const app = await Client.connect("fashn-ai/fashn-vton-1.5");

const base = "https://huggingface.co/spaces/fashn-ai/fashn-vton-1.5/resolve/main/assets/examples/";

console.log("Gerando imagem... Aguarde!");

const resultado = await app.predict("/try_on", {
  person_image: handle_file(base + "person3.png"),
  garment_image: handle_file(base + "garment3.jpeg"),
  category: "tops",
  garment_photo_type: "flat-lay",
  num_timesteps: 25,
  guidance_scale: 1.5,
  seed: 42,
  segmentation_free: true
});

console.log("Resultado:");
console.log(resultado.data);