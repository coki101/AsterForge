const shapes:Record<string,string> = {
 'ASTER CORE':'M12 2.5 20.2 7.3v9.4L12 21.5l-8.2-4.8V7.3Z M12 7l4.3 2.5v5L12 17l-4.3-2.5v-5Z M12 2.5V7m8.2.3-3.9 2.2m3.9 7.2-3.9-2.2M12 17v4.5M3.8 16.7l3.9-2.2M3.8 7.3l3.9 2.2',
 DEVELOPER:'M8 5H3v14h5m8-14h5v14h-5M9 8l-4 4 4 4m6-8 4 4-4 4m-2-9-2 10',
 RESEARCHER:'M4 4h13v13H4zM7 7h7m-7 3h4m-4 3h3m8 3 4 4m-3-7a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z',
 SECURITY:'M12 2.5 21 6v6c0 4.5-3.5 7.5-9 10-5.5-2.5-9-5.5-9-10V6Z M8.5 12l2.5 2.5 4.5-5',
 'DATA ANALYST':'M3 19h18M4 17v-6h3v6m4 0V7h3v10m4 0V3h3v14M3 8l5-3 5-2',
 'SOLANA ANALYST':'M5 4h14l2 3H3Zm-2 7h18l-2 3H5Zm2 7h14l2 3H3Z',
 DESIGNER:'M4 18V6l8-4 8 4v12l-8 4Zm0-12 8 5 8-5m-8 5v11m-4-9 4 2.5 4-2.5',
 AUTOMATION:'M12 3 7 6v4l5 3 5-3V6Zm0 10v4m-3 3H3v-6h6Zm6 0h6v-6h-6ZM9 17h6',
 'TEST ENGINEER':'M7 4h10v3h3v14H4V7h3Zm2 0V2h6v2M8 13l3 3 5-6M8 8h8',
 DOCUMENTATION:'M4 3h12l4 4v14H4Zm12 0v5h4M8 11h8m-8 4h8m-8 4h5',
 CUSTOM:'M6 4h12l3 4v12H3V8Zm6 0V1M8 11h1m6 0h1m-8 5h8'
};
export const specialties=Object.keys(shapes).filter(role=>role!=='CUSTOM');
export default function AgentGlyph({role,size=22}:{role:string;size?:number}){return <span className="agent-glyph" aria-hidden="true"><svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.45" strokeLinecap="round" strokeLinejoin="round"><path d={shapes[role.toUpperCase()]??shapes.CUSTOM}/></svg></span>}
