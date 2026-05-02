export const Footer = () => {
  const currentYear = new Date().getFullYear();

  return (
    <footer className="relative z-10 border-t border-border/50 bg-background/60 backdrop-blur-xl">
      <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8 py-6">
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
          {/* Brand */}
          <a
            href="/"
            className="flex items-center select-none"
            aria-label="IpMona — Home"
          >
            <img
              src="/ipmona-logo.png"
              alt="IpMona"
              className="h-9 sm:h-10 w-auto drop-shadow-[0_0_10px_rgba(99,102,241,0.3)]"
              draggable={false}
            />
          </a>

          {/* Copyright */}
          <p className="text-xs text-muted-foreground text-center">
            &copy; {currentYear} IpMona. All rights reserved.
          </p>

          {/* Links */}
          <div className="flex items-center gap-4">
            <span className="text-xs text-muted-foreground">Privacy</span>
            <span className="text-xs text-muted-foreground">Terms</span>
          </div>
        </div>
      </div>
    </footer>
  );
};
