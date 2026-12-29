import "./loading-hint.css";

/** 全黑等待載入時，畫面中央的「載入中」。過一下才淡入，很快就載完時不會閃一下；只顯示，不接收操作 */
export function LoadingHint() {
  return <p className="loading-hint" role="status">載入中<span aria-hidden="true"><i /><i /><i /></span></p>;
}
