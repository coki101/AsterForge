import {screen} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {describe,it,expect} from 'vitest';
import Automations from '../pages/Automations';
import {renderCore,transport} from './harness';
describe('AI flows',()=>{
  it('submits actual schedule and agent IDs to the backend',async()=>{
    let submitted:unknown;
    transport({handle:(path,data)=>{if(path==='/core/flows'){submitted=data;return Response.json({id:'flow'})}}});
    await renderCore(<Automations/>);
    await userEvent.type(screen.getByLabelText('Flow name'),'Daily review');await userEvent.type(screen.getByLabelText('Mission'),'Read notes');await userEvent.click(screen.getByLabelText('QA Analyst'));
    await userEvent.click(screen.getByRole('button',{name:'Create flow'}));
    expect(submitted).toEqual({name:'Daily review',goal:'Read notes',interval:60,agents:['a']});
  });
});
