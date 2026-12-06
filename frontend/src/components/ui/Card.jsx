import { glass } from "../../styles";

// Carte "verre" du TP (bg-slate-900/70 + backdrop-blur) adaptée au thème.
export default function Card({ as: Tag = "div", className = "", children, ...props }) {
  return (
    <Tag className={`${glass} ${className}`} {...props}>
      {children}
    </Tag>
  );
}
