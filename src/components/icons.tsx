import type { CSSProperties } from "react";
type IconProps = {
  size?: number;
  fill?: string;
  className?: string;
  style?: CSSProperties;
};
function icon(name: string, filled?: string) {
  return function Icon({ size = 20, fill, className = "", style }: IconProps) {
    return (
      <span
        aria-hidden="true"
        className={`app-icon bi bi-${fill === "currentColor" && filled ? filled : name} ${className}`}
        style={{ fontSize: size, ...style }}
      />
    );
  };
}
export const House = icon("house");
export const Minus = icon("dash");
export const Fit = icon("arrows-fullscreen");
export const GitBranch = icon("diagram-2");
export const Search = icon("search");
export const Bookmark = icon("bookmark", "bookmark-fill");
export const UserRound = icon("person");
export const Settings = icon("gear");
export const Feather = icon("pencil-square");
export const FileText = icon("file-earmark-text");
export const LockKeyhole = icon("lock");
export const ArrowUpRight = icon("arrow-up-right");
export const Sun = icon("sun");
export const Moon = icon("moon");
export const ArrowLeft = icon("arrow-left");
export const X = icon("x");
export const LogOut = icon("box-arrow-right");
export const ChevronRight = icon("chevron-right");
export const ChevronLeft = icon("chevron-left");
export const ChevronDown = icon("chevron-down");
export const Network = icon("diagram-3");
export const MessagesSquare = icon("chat-square-text");
export const Play = icon("play-fill");
export const Plus = icon("plus");
export const ArrowUp = icon("arrow-up");
export const ArrowDown = icon("arrow-down");
export const Check = icon("check");
export const LoaderCircle = icon("arrow-repeat");
export const Heart = icon("heart", "heart-fill");
export const MessageCircle = icon("chat");
export const MoreHorizontal = icon("three-dots");
export const Eye = icon("eye");
export const EyeOff = icon("eye-slash");
export const Info = icon("info-circle");
export const Download = icon("download");
export const ZoomIn = icon("zoom-in");
export const ImagePlus = icon("image");
export const RotateCw = icon("arrow-clockwise");
