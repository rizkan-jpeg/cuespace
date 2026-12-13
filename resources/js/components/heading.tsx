export default function Heading({ title, description, level = 2 }: { title: string; description?: string; level?: 1 | 2 }) {
    const Tag = level === 1 ? 'h1' : 'h2';
    return (
        <>
            <div className="mb-8 space-y-0.5">
                <Tag className="text-xl font-semibold tracking-tight">{title}</Tag>
                {description && <p className="text-muted-foreground text-sm">{description}</p>}
            </div>
        </>
    );
}
