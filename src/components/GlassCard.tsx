import type {ReactNode} from 'react';
export default function GlassCard({children,className='',glow=false,hover=true}:{children:ReactNode;className?:string;glow?:boolean;hover?:boolean}){
 return <section className={'af-card '+(glow?'af-card-accent ':'')+(hover?'af-card-hover ':'')+className}><div className="af-card-content">{children}</div></section>
}
