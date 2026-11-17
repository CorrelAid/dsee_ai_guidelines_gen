import { describe, expect, it } from 'vitest';
import { genderForm } from './gender.ts';

describe('genderForm', () => {
	const star = 'Partner*innen';
	const binary = 'Partnerinnen und Partner';
	it('star', () => expect(genderForm(star, binary, 'star')).toBe('Partner*innen'));
	it('colon', () => expect(genderForm(star, binary, 'colon')).toBe('Partner:innen'));
	it('binary', () => expect(genderForm(star, binary, 'binary')).toBe(binary));
	it('colon replaces every star', () =>
		expect(genderForm('Spender*innen und Helfer*innen', '', 'colon')).toBe(
			'Spender:innen und Helfer:innen'
		));
});
