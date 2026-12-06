// Fond de page fixe (comme au TP) : photo optionnelle, voile dégradé, deux lueurs
// qui dérivent lentement (CSS, transform uniquement) et un grain léger.
// Performance : tant que les lueurs bougent, chaque carte "verre" (backdrop-blur)
// recalcule son flou à chaque image. On ne les anime donc qu'à partir de lg (écrans
// d'ordinateur) ; sur téléphone elles restent fixes. Le grain n'utilise pas de mode
// de fusion (une passe plein écran de moins par image).
// Les lueurs s'arrêtent aussi sous "mouvement réduit" (règle globale dans index.css).
export default function AnimatedBackground({ image, imagePosition = "center", strength = "normal" }) {
  const voile =
    strength === "fort"
      ? "bg-gradient-to-b from-bg/80 via-bg/85 to-bg"
      : "bg-gradient-to-b from-bg/30 via-bg/60 to-bg";

  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      {image && (
        <img
          src={image}
          alt=""
          className="absolute inset-0 h-full w-full object-cover"
          style={{ objectPosition: imagePosition }}
        />
      )}
      <div className={`absolute inset-0 ${voile}`} />
      <div className="absolute lg:animate-lueur -top-1/4 -left-1/4 size-[70vmax] rounded-full bg-accent/10 blur-3xl" />
      <div className="absolute lg:animate-lueur-inverse -right-1/4 -bottom-1/3 size-[60vmax] rounded-full bg-sky-500/10 blur-3xl" />
      <div className="grain absolute inset-0 opacity-[0.035]" />
    </div>
  );
}
