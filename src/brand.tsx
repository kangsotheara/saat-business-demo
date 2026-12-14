import { asset } from './assets';

// Use the supplied blue-briefcase logo at its native aspect ratio on white.
// The dark launcher artwork belongs to the manifest, touch icon and favicon only.
export function BrandLogo({ className }: { className: string }) {
  return <img className={'saat-logo ' + className} src={asset('/media/app-logo.png')}
    alt="" width={56} height={56} decoding="sync" />;
}
