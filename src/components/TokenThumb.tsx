import { useState } from 'react';

interface TokenThumbProps {
  logo?: string;
  ticker: string;
  size?: number;
}

export function TokenThumb({ logo, ticker, size = 34 }: TokenThumbProps) {
  const [failed, setFailed] = useState(false);

  if (logo && !failed) {
    return (
      <div
        className="ticker-thumb"
        style={{ width: size, height: size, padding: 3, overflow: 'hidden' }}
      >
        <img
          src={logo}
          alt={ticker}
          className="token-logo-img"
          loading="lazy"
          onError={() => setFailed(true)}
        />
      </div>
    );
  }

  return (
    <div
      className="ticker-thumb"
      style={{
        width: size,
        height: size,
        fontSize: ticker.length > 4 ? 9.5 : 11,
      }}
    >
      {ticker.slice(0, 5)}
    </div>
  );
}
