import {screen,within} from '@testing-library/react';
import {describe,it,expect,vi} from 'vitest';
import Dashboard from '../pages/Dashboard';
import {renderCore,transport} from './harness';
vi.mock('../components/Scene3D',()=>({default:()=>null}));
vi.mock('recharts',async(importOriginal)=>{const actual=await importOriginal<typeof import('recharts')>();return {...actual,ResponsiveContainer:()=>null}});
describe('Dashboard',()=>{
  it('shows real empty statistics, not fabricated historical counts',async()=>{
    transport();await renderCore(<Dashboard/>);
    expect(screen.getByRole('heading',{name:'Command Center'})).toBeInTheDocument();
    const card=screen.getByText('Neural Conversations').parentElement!;
    expect(within(card).getByText('0')).toBeInTheDocument();
    expect(screen.queryByText('156')).not.toBeInTheDocument();
    expect(within(screen.getByText('Success Rate').parentElement!).getByText('—')).toBeInTheDocument();
  });
});
