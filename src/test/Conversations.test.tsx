import {screen} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {describe,it,expect} from 'vitest';
import Conversations from '../pages/Conversations';
import {renderCore,transport} from './harness';
describe('Neural chat',()=>{
  it('requires agent and text, displays backend failure rather than fake answer',async()=>{
    transport({handle:path=>path==='/core/runs'?Response.json({error:'Queue limit reached'},{status:429}):undefined});await renderCore(<Conversations/>);
    const button=screen.getByRole('button',{name:'Start mission'});
    expect(button).toBeDisabled();
    await userEvent.click(await screen.findByLabelText('QA Analyst · qwen2.5:3b'));
    await userEvent.type(screen.getByPlaceholderText('Describe your mission...'),'Review tests');
    await userEvent.click(button);expect(await screen.findByRole('alert')).toHaveTextContent('Queue limit reached');
  });
});
