interface GoogleLoginButtonProps {
  onClick: () => void
  loading?: boolean
  disabled?: boolean
}

export default function GoogleLoginButton({
  onClick,
  loading = false,
  disabled = false,
}: GoogleLoginButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled || loading}
      className="w-full flex items-center justify-center gap-3 bg-white text-[#1f1f1f] border border-gray-300 py-3 px-4 rounded-sm text-sm font-medium hover:bg-gray-100 transition disabled:opacity-50 disabled:cursor-not-allowed"
    >
      <svg
        viewBox="0 0 48 48"
        className="w-5 h-5 shrink-0"
        aria-hidden="true"
      >
        <path
          fill="#4285F4"
          d="M43.6 24.5c0-1.4-.1-2.8-.4-4.1H24v7.8h11a9.4 9.4 0 0 1-4.1 6.2v5h6.6c3.9-3.6 6.1-8.8 6.1-14.9z"
        />
        <path
          fill="#34A853"
          d="M24 44c5.5 0 10.1-1.8 13.5-4.6l-6.6-5c-1.8 1.2-4.2 1.9-6.9 1.9-5.3 0-9.8-3.6-11.4-8.4H5.8v5.2A20 20 0 0 0 24 44z"
        />
        <path
          fill="#FBBC05"
          d="M12.6 27.9a12 12 0 0 1 0-7.8v-5.2H5.8a20 20 0 0 0 0 18.2z"
        />
        <path
          fill="#EA4335"
          d="M24 11.7c3 0 5.7 1 7.8 3l5.8-5.8A19.2 19.2 0 0 0 24 4 20 20 0 0 0 5.8 14.9l6.8 5.2c1.6-4.8 6.1-8.4 11.4-8.4z"
        />
      </svg>

      {loading ? 'Conectando...' : 'Entrar com Google'}
    </button>
  )
}