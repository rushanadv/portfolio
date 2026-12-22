export function StructuredData({ data }: { data: object }) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{
        // "<" could otherwise close the script element.
        __html: JSON.stringify(data).replace(/</g, "\\u003c"),
      }}
    />
  );
}
