import { BrandMark } from './BrandMark'

export function BootScreen({ fatal = false }: { fatal?: boolean }): React.ReactNode {
  return (
    <div className="boot-screen" role={fatal ? 'alert' : 'status'}>
      <BrandMark size={64} />
      {fatal ? (
        <p className="boot-screen__text">
          NetEcho could not start. Please close and open the app again.
        </p>
      ) : (
        <span className="boot-screen__spinner" aria-hidden="true" />
      )}
    </div>
  )
}
