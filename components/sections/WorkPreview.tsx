// Floating live 3D preview for the work list (drawn into the shared canvas by lib/runtime.ts).
export default function WorkPreview() {
  return (
    <>
      <div className="work-preview" id="workPreview" aria-hidden="true"><div className="view" data-preview-view=""></div></div>
      <div className="work-preview__label" id="workPreviewLabel" aria-hidden="true">Live preview</div>
    </>
  );
}
