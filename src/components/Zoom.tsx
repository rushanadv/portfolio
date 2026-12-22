"use client";

import Image from "next/image";
import { useRef, type ReactNode } from "react";

/** A button that opens one picture large. */
export function Zoom({
  src,
  alt,
  caption,
  label,
  className,
  children,
}: {
  src: string;
  alt: string;
  caption: string;
  /** Names the button when its content is only a picture. */
  label?: string;
  className?: string;
  children: ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  return (
    <>
      <button
        type="button"
        className={className}
        aria-label={label}
        onClick={() => dialog.current!.showModal()}
      >
        {children}
      </button>
      <dialog
        ref={dialog}
        className="certificate"
        aria-label={caption}
        data-lenis-prevent=""
        onClick={(event) => {
          if (event.target === event.currentTarget) event.currentTarget.close();
        }}
      >
        <Image src={src} alt={alt} width={1600} height={1150} sizes="90vw" />
        <div>
          <p>{caption}</p>
          <form method="dialog">
            <button className="button">Close</button>
          </form>
        </div>
      </dialog>
    </>
  );
}
