import type {ReactNode} from 'react';
import {motion} from 'framer-motion';
export function Panel({title,description,children}:{title:string;description:string;children:ReactNode}){
  return <motion.div initial={{opacity:0,y:12}} animate={{opacity:1,y:0}} className="p-5 md:p-8 max-w-6xl mx-auto"><header className="mb-8"><h1 className="text-3xl font-bold bg-gradient-to-r from-white via-indigo-200 to-purple-400 bg-clip-text text-transparent">{title}</h1><p className="text-sm text-white/50 mt-2">{description}</p></header>{children}</motion.div>;
}
export function ErrorText({value}:{value:string}){return value?<p role="alert" className="text-sm text-rose-300 mt-3">{value}</p>:null}
