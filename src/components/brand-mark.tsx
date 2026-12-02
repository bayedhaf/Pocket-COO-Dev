import Image from "next/image";

export function BrandMark() {
  return (
    <Image
      src="/pocket-coo-logo.png"
      alt=""
      aria-hidden="true"
      width={272}
      height={394}
      className="size-8 shrink-0 object-contain"
    />
  );
}
