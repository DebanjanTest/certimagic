import type { SVGProps } from 'react';

export function Logo(props: SVGProps<SVGSVGElement>) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 256 256"
      width="1em"
      height="1em"
      {...props}
    >
      <path fill="none" d="M0 0h256v256H0z" />
      <path
        fill="currentColor"
        d="M148.2 200.9a88 88 0 1 1 5-55.2 8 8 0 0 1-15.9 1.8 72 72 0 1 0-3.1 44.5 8 8 0 0 1 14 8.9Z"
      />
      <path
        fill="currentColor"
        d="m231.4 75.1-40-24a8 8 0 0 0-8.8 1.8L160.9 83a8 8 0 0 0 4.4 14.8l20.9-4.2-8.3 36.3a8 8 0 0 0 14.8 4.4l15.1-40a8 8 0 0 0-4.4-10.4l32-16a8 8 0 0 0-10-12.8ZM200 48a8 8 0 0 0-13.6-4.9l-4.3 8.6a8 8 0 0 0 7.3 11.2l9.5-1.9a8 8 0 0 0 .9-13Z"
      />
    </svg>
  );
}
