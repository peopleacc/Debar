import React from 'react'

export default function LogoSVG({ className = "w-6 h-6" }: { className?: string }) {
  return (
    <span style={{ display: "inline-flex", transform: "rotate(90deg)" }}>
      <svg
        className={className}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        xmlns="http://www.w3.org/2000/svg"
      >
        <path d="M3 18v-6a9 9 0 0 1 18 0v6" />
        <path d="M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3zM3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3z" />
        <path d="M21 12v3a2 2 0 0 1-2 2h-3" />
      </svg>
    </span>
  )
}
