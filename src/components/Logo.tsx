type Props = { src?: string; className?: string; alt?: string };
export default function Logo({ src, className = '', alt = 'RestroPOS logo' }: Props) {
  return <img className={`brand-logo ${className}`} src={src || '/assets/restropos-icon-512.png'} alt={alt} />;
}
