import {render,screen} from '@testing-library/react';
import {describe,it,expect,vi} from 'vitest';
import App from '../App';
import {transport} from './harness';
vi.mock('../components/ParticleField',()=>({default:()=>null}));
vi.mock('../components/AuroraBackground',()=>({default:()=>null}));
vi.mock('../components/Scene3D',()=>({default:()=>null}));
describe('App',()=>{
  it('requires authentication and disables private navigation for guests',async()=>{
    transport({signed:false});render(<App/>);
    expect(await screen.findByRole('heading',{name:'ASTERFORGE',exact:true})).toBeInTheDocument();
    expect(screen.getByRole('button',{name:'Neural Chat'})).toBeDisabled();
  });
});
