import type {ReactNode} from 'react';
import {motion} from 'framer-motion';
import {useGraphics} from './visual/Graphics';
export function Panel({title,description,children}:{title:string;description:string;children:ReactNode}){
 return <motion.div initial={{opacity:0,y:8}} animate={{opacity:1,y:0}} transition={{duration:.26}} className="af-page"><header className="af-page-header"><div><h1>{title}</h1><p>{description}</p></div></header>{children}</motion.div>
}
export function ErrorText({value}:{value:string}){return value?<p role="alert" className="af-error">{value}</p>:null}
