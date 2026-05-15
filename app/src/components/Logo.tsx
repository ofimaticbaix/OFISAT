interface Props {
  size?: number;
  withText?: boolean;
}

const Logo = ({ size = 32, withText = true }: Props) => {
  return (
    <div className="flex items-center gap-2.5">
      <div
        className="brand-gradient rounded-xl flex items-center justify-center text-white font-bold shadow-sm"
        style={{ width: size, height: size, fontSize: size * 0.5 }}
      >
        O
      </div>
      {withText && (
        <span className="font-bold tracking-tight text-lg text-[var(--color-text)]">
          ofisat
        </span>
      )}
    </div>
  );
};

export default Logo;
