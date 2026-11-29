"use client";

export function SourceErrorTip({ message }: { message: string }) {
  return (
    <div className="error-tip mt-1.5 max-w-2xl" tabIndex={0}>
      <p className="error-tip-line text-[0.75rem] text-alert">
        最近出错：{message}
      </p>
      <div className="error-tip-bubble" role="tooltip">
        {message}
      </div>
    </div>
  );
}
