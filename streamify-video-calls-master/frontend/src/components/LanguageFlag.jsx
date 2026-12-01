import { LANGUAGE_TO_FLAG } from "../constants";

const LanguageFlag = ({ language }) => {
  const code = LANGUAGE_TO_FLAG[String(language || "").toLowerCase()];
  if (!code) return null;

  return (
    <img
      src={`https://flagcdn.com/24x18/${code}.png`}
      alt=""
      aria-hidden="true"
      className="mr-1 inline-block h-3"
      loading="lazy"
      decoding="async"
    />
  );
};

export default LanguageFlag;
